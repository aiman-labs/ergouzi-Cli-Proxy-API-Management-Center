/**
 * 日志相关 API
 */

import type { ApiError } from '@/types';
import { apiClient } from './client';
import { parseApiErrorResponse } from './apiError';
import { LOGS_TIMEOUT_MS } from '@/utils/constants';
import { isRecord } from '@/utils/helpers';

export interface LogsQuery {
  after?: number | string;
  cursor?: string;
  limit?: number;
}

export interface LogsResponse {
  lines: string[];
  latestAfter?: number | string;
  requestLogHomeIpById?: Record<string, string>;
  nextCursor?: string;
  cursorReset?: boolean;
}

export interface ErrorLogFile {
  name: string;
  size?: number;
  modified?: number;
}

export interface ErrorLogsResponse {
  files: ErrorLogFile[];
}

const stringValue = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const booleanValue = (value: unknown): boolean =>
  value === true || (typeof value === 'string' && value.trim().toLowerCase() === 'true');

const unixSecondsFromValue = (value: unknown): number => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const text = stringValue(value);
  if (!text) return 0;
  const asNumber = Number(text);
  if (Number.isFinite(asNumber)) return asNumber;
  const asDate = Date.parse(text);
  return Number.isFinite(asDate) ? Math.floor(asDate / 1000) : 0;
};

export const normalizeLogsResponse = (data: unknown): LogsResponse => {
  if (!isRecord(data)) {
    return { lines: [] };
  }

  if (Array.isArray(data.logs)) return normalizeHomeLogs(data);
  const lines = Array.isArray(data.lines)
    ? data.lines.filter((line): line is string => typeof line === 'string')
    : [];
  const latestTimestamp = unixSecondsFromValue(data['latest-timestamp']);

  return {
    lines,
    latestAfter: latestTimestamp > 0 ? latestTimestamp : undefined,
    // An explicit empty cursor clears the previous cursor after a reset.
    nextCursor: typeof data['next-cursor'] === 'string' ? data['next-cursor'] : undefined,
    cursorReset: booleanValue(data['cursor-reset']),
  };
};

export interface LogsRequestOptions {
  signal?: AbortSignal;
}

export interface RequestLogOptions extends LogsRequestOptions {
  homeIp?: string;
}

const normalizeErrorLogsResponse = (data: unknown): ErrorLogsResponse => {
  if (!isRecord(data) || !Array.isArray(data.files)) return { files: [] };
  return {
    files: data.files.flatMap((file): ErrorLogFile[] => {
      if (!isRecord(file) || typeof file.name !== 'string' || !file.name.trim()) return [];
      return [
        {
          name: file.name,
          size:
            typeof file.size === 'number' && Number.isFinite(file.size) && file.size >= 0
              ? file.size
              : undefined,
          modified: unixSecondsFromValue(file.modified) || undefined,
        },
      ];
    }),
  };
};

/** Decode download bodies without interpreting successful log contents as API errors. */
export const responseDataToText = async (data: unknown): Promise<string> => {
  if (data instanceof Blob) return data.text();
  if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) {
    return new TextDecoder().decode(data);
  }
  if (typeof data === 'string') return data;
  if (data === undefined || data === null) return '';
  try {
    return JSON.stringify(data, null, 2) ?? String(data);
  } catch {
    return String(data);
  }
};

const PREVIEW_LIMIT = 2 * 1024 * 1024;
export class LogPreviewTooLargeError extends Error {}

const requestPath = (id: string) => `/observability/logs/requests/${encodeURIComponent(id)}`;
const errorPath = (name: string) => `/observability/logs/errors/${encodeURIComponent(name)}`;

async function readPreview(stream: ReadableStream<Uint8Array>, length?: unknown): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  try {
    if (Number(length) > PREVIEW_LIMIT) throw new LogPreviewTooLargeError();
    while (true) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > PREVIEW_LIMIT) throw new LogPreviewTooLargeError();
      text += decoder.decode(value, { stream: true });
    }
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

const downloadLog = async (path: string, options: LogsRequestOptions, preview = false, homeIp?: string) => {
  try {
    return await apiClient.getRaw(path, {
      ...options,
      ...(homeIp ? { params: { home_ip: homeIp } } : {}),
      ...(preview ? { adapter: 'fetch', responseType: 'stream' } : { responseType: 'blob' }),
      timeout: LOGS_TIMEOUT_MS,
    });
  } catch (error: unknown) {
    // The client already emitted unauthorized on 401 and normalized the Axios error.
    // It retains the body in data/details, NOT response.data. Preserve its identity,
    // status, transport code and body while enriching the human-readable error.
    if (error instanceof Error) {
      const apiError = error as ApiError;
      const body = apiError.data ?? apiError.details;
      if (body instanceof Blob || (preview && body instanceof ReadableStream)) {
        try {
          const text = body instanceof Blob ? await body.text() : await readPreview(body);
          const parsed = parseApiErrorResponse(JSON.parse(text), apiError.message);
          apiError.message = parsed.message;
          if (parsed.apiCode !== undefined) apiError.apiCode = parsed.apiCode;
        } catch {
          // Unreadable/non-JSON bodies must not mask the original transport failure.
        }
      }
    }
    throw error;
  }
};

export interface HomeLogRecord {
  id?: number;
  timestamp?: string | number;
  client_ip?: string;
  request_id?: string;
  home_ip?: string;
  level?: string;
  line?: string;
  created_at?: string | number;
}

const numberValue = (value: unknown): number | undefined => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const positiveNumberValue = (value: unknown): number | undefined => {
  const parsed = numberValue(value);
  return parsed !== undefined && parsed > 0 ? parsed : undefined;
};

const homeRecordsFromPayload = (data: Record<string, unknown>): HomeLogRecord[] =>
  Array.isArray(data.logs)
    ? data.logs.filter((entry): entry is HomeLogRecord => isRecord(entry))
    : [];

const homeCursorFromRecord = (record: HomeLogRecord): string => {
  const timestamp = stringValue(record.timestamp);
  if (timestamp) return timestamp;
  const createdAt = stringValue(record.created_at);
  return createdAt;
};

const normalizeHomeLogs = (data: Record<string, unknown>): LogsResponse => {
  const rawLogs = homeRecordsFromPayload(data);
  const orderedLogs = [...rawLogs].reverse();
  const lines = orderedLogs
    .map((record) => record.line)
    .filter((line): line is string => typeof line === 'string' && line.length > 0);
  const requestLogHomeIpById = orderedLogs.reduce<Record<string, string>>((acc, record) => {
    const requestId = stringValue(record.request_id);
    const homeIp = stringValue(record.home_ip);
    if (requestId && homeIp) {
      acc[requestId] = homeIp;
    }
    return acc;
  }, {});
  const latestCursor = rawLogs.reduce<string | undefined>((latest, record) => {
    const cursor = homeCursorFromRecord(record);
    if (!cursor) return latest;
    if (!latest) return cursor;
    const latestTime = Date.parse(latest);
    const cursorTime = Date.parse(cursor);
    if (!Number.isFinite(latestTime) || !Number.isFinite(cursorTime)) return latest;
    return cursorTime > latestTime ? cursor : latest;
  }, undefined);

  return {
    lines,
    latestAfter: latestCursor,
    requestLogHomeIpById,
  };
};

const fetchCompleteHomeLogs = async (
  firstPage: Record<string, unknown>,
  params: LogsQuery,
  options: LogsRequestOptions
): Promise<Record<string, unknown>> => {
  const requestedLimit = positiveNumberValue(params.limit);
  const firstPageLimit = positiveNumberValue(firstPage.limit);
  const pageLimit = firstPageLimit ?? requestedLimit;
  const total = numberValue(firstPage.total);
  const firstOffset = numberValue(firstPage.offset) ?? 0;
  const records = homeRecordsFromPayload(firstPage);

  if (requestedLimit === undefined || pageLimit === undefined || total === undefined) {
    return firstPage;
  }

  const targetCount = Math.min(requestedLimit, Math.max(total - firstOffset, 0));

  if (records.length >= targetCount) {
    return { ...firstPage, logs: records, limit: records.length, offset: firstOffset };
  }

  const remaining = targetCount - records.length;
  const baseOffset = firstOffset + records.length;
  const pageRequests: Array<{ offset: number; limit: number }> = [];
  let collected = 0;
  while (collected < remaining && baseOffset + collected < total) {
    const pageSize = Math.min(pageLimit, remaining - collected);
    pageRequests.push({ offset: baseOffset + collected, limit: pageSize });
    collected += pageSize;
  }

  const pages = await Promise.all(
    pageRequests.map(async ({ offset, limit }) => {
      const data = await apiClient.get('/observability/logs', {
        ...options,
        params: { ...params, limit, offset },
        timeout: LOGS_TIMEOUT_MS,
      });
      if (!isRecord(data) || !Array.isArray(data.logs)) return [];
      return homeRecordsFromPayload(data);
    })
  );

  pages.forEach((pageRecords) => records.push(...pageRecords));

  return { ...firstPage, logs: records, limit: records.length, offset: firstOffset };
};

export const logsApi = {
  async fetchLogs(params: LogsQuery = {}, options: LogsRequestOptions = {}): Promise<LogsResponse> {
    const data = await apiClient.get('/observability/logs', {
      ...options,
      params,
      timeout: LOGS_TIMEOUT_MS,
    });
    if (isRecord(data) && Array.isArray(data.logs))
      return normalizeLogsResponse(await fetchCompleteHomeLogs(data, params, options));
    return normalizeLogsResponse(data);
  },

  clearLogs: (options: LogsRequestOptions = {}) => apiClient.delete('/observability/logs', options),

  async fetchErrorLogs(options: LogsRequestOptions = {}): Promise<ErrorLogsResponse> {
    const data = await apiClient.get('/observability/logs/errors', {
      ...options,
      timeout: LOGS_TIMEOUT_MS,
    });
    return normalizeErrorLogsResponse(data);
  },

  async previewLog(item: ErrorLogFile, requestId: string | undefined, signal: AbortSignal, homeIp?: string) {
    if ((item.size ?? 0) > PREVIEW_LIMIT) throw new LogPreviewTooLargeError();
    const path = requestId ? requestPath(requestId) : errorPath(item.name);
    const response = await downloadLog(path, { signal }, true, homeIp);
    return readPreview(response.data, response.headers['content-length']);
  },

  downloadErrorLog: (filename: string, options: LogsRequestOptions = {}) =>
    downloadLog(errorPath(filename), options),

  downloadRequestLogById: (id: string, { homeIp, ...options }: RequestLogOptions = {}) =>
    downloadLog(`/observability/logs/requests/${encodeURIComponent(id)}`, options, false, homeIp),
};
