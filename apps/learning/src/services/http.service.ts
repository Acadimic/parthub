import { type SuccessResponse } from '@repo/shared/responses';
import axios, { type AxiosError } from 'axios';
import { API, StorageKey, Subdomain } from '../enums';
import { generateAndSetNewToken } from '../utils/firebase';
import { getTimezone, getTimezoneOffset, getToken, handleError } from '../utils/helpers';
import { toPayload } from '@repo/ui/lib';

/** Proxied to the server by the rewrite in next.config.js. */
const API_BASE_PATH = '/api';

export const callDefaultApi = () => axios.create();

const createAxiosInstance = (isUnAuth: boolean) => {
  const axiosInstance = axios.create({
    baseURL: API_BASE_PATH,
    headers: {
      'Content-Type': 'application/json',
      // Sent on every request, not just authenticated ones: the server refuses an authenticated or
      // private request that cannot say which app it came from, and @Subdomains routes read it to
      // decide access. It used to be set inside the auth interceptor, so unauthenticated calls
      // carried neither it nor a timezone.
      app: Subdomain.LEARN,
      timezone: getTimezone(),
      'timezone-offset': getTimezoneOffset(),
    },
  });

  if (isUnAuth) return axiosInstance;

  axiosInstance.interceptors.request.use(async (config) => {
    await generateAndSetNewToken();
    try {
      const token = getToken(Subdomain.LEARN);
      if (config.headers && token) {
        config.headers.Authorization = `Bearer ${token}`;
        config.headers.organization = localStorage.getItem(StorageKey.ORGANIZATION);
      }
      return config;
    } catch (error) {
      console.error('Axios req error: ', error);
      return config;
    }
  });

  axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => Promise.reject(error),
  );

  return axiosInstance;
};

/**
 * Calls an authenticated endpoint. `T` is the response contract from
 * `@repo/shared`, so the caller gets `{ data: T }` rather than `any`.
 */
export const callAuthApi = async <T = unknown>(
  url: string,
  method: API,
  data?: object | null,
  shouldNotThrowError?: boolean,
): Promise<SuccessResponse<T>> => {
  try {
    const axiosInstance = createAxiosInstance(false);
    // Strip UI-only keys here rather than at each call site: the server's validation pipe runs
    // with `forbidNonWhitelisted`, so one `isNew` on a posted store instance fails the whole
    // request. Binary uploads go through `callDefaultApi` and never reach this.
    const body = data ? toPayload(data) : data;
    const response =
      method === API.POST ? await axiosInstance.post(url, body) : await axiosInstance.get(url, { params: body });
    return response.data;
  } catch (error) {
    // handleError throws unless the caller opted out, in which case there is nothing to return.
    handleError(error as AxiosError, shouldNotThrowError);
    return { data: undefined as T };
  }
};

/**
 * A POST that outlives the page: `keepalive` lets the browser finish it after the tab is hidden or
 * closed, which an axios request is not promised. It uses the token already held, without a
 * refresh, and reports nothing back; for a last send of work in progress only.
 */
export const sendAuthOnLeave = async (url: string, data: object): Promise<boolean> => {
  const token = getToken(Subdomain.LEARN);
  if (!token) return false;
  return fetch(`${API_BASE_PATH}/${url}`, {
    method: 'POST',
    keepalive: true,
    headers: {
      'Content-Type': 'application/json',
      app: Subdomain.LEARN,
      timezone: getTimezone(),
      'timezone-offset': String(getTimezoneOffset()),
      Authorization: `Bearer ${token}`,
      organization: localStorage.getItem(StorageKey.ORGANIZATION) ?? '',
    },
    body: JSON.stringify(toPayload(data)),
  })
    .then((response) => response.ok)
    .catch(() => false);
};

export const callUnAuthApi = async <T = unknown>(
  url: string,
  method: API,
  data?: object | null,
  shouldNotThrowError?: boolean,
): Promise<SuccessResponse<T>> => {
  try {
    const axiosInstance = createAxiosInstance(true);
    const body = data ? toPayload(data) : data;
    const response =
      method === API.POST ? await axiosInstance.post(url, body) : await axiosInstance.get(url, { params: body });
    return response.data;
  } catch (error) {
    // handleError throws unless the caller opted out, in which case there is nothing to return.
    handleError(error as AxiosError, shouldNotThrowError);
    return { data: undefined as T };
  }
};
