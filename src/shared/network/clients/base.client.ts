import { Logger } from '@nestjs/common';
import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { createRequestInterceptor } from '../interceptors/request.interceptor';
import { createResponseInterceptor } from '../interceptors/response.interceptor';

export interface IBaseAxiosRequest extends AxiosRequestConfig {
  delayTimeMs?: number;
}

export type IBaseClientConfig = Pick<
  AxiosRequestConfig,
  'headers' | 'httpsAgent' | 'httpAgent' | 'decompress' | 'responseType'
>;

export class BaseClient {
  public instance: AxiosInstance;
  private readonly logger: Logger;
  private clientName: string;

  constructor(baseURL: string, clientName: string, config?: IBaseClientConfig) {
    this.clientName = clientName;
    this.logger = new Logger(`${clientName}Client`);

    const axiosConfig: IBaseAxiosRequest = {
      baseURL,
      timeout: 15 * 1000, // 15 seconds
      ...config,
    };

    this.instance = axios.create(axiosConfig);

    this.setupRetry();
    this.setupInterceptors();
  }

  private setupRetry(): void {
    // TODO: Implement retry logic with exponential backoff
  }

  private setupInterceptors(): void {
    const requestInterceptor = createRequestInterceptor(this.logger, this.clientName);
    const responseInterceptor = createResponseInterceptor(this.logger, this.clientName);

    this.instance.interceptors.request.use(
      requestInterceptor.onFulfilled,
      requestInterceptor.onRejected,
    );

    this.instance.interceptors.response.use(
      responseInterceptor.onFulfilled,
      responseInterceptor.onRejected,
    );
  }

  public get<T = any>(urlPath: string, config?: AxiosRequestConfig) {
    return this.instance.get<T>(urlPath, config);
  }

  public post<T = any>(urlPath: string, data?: any, config?: AxiosRequestConfig) {
    return this.instance.post<T>(urlPath, data, config);
  }

  public put<T = any>(urlPath: string, data?: any, config?: AxiosRequestConfig) {
    return this.instance.put<T>(urlPath, data, config);
  }

  public patch<T = any>(urlPath: string, data?: any, config?: AxiosRequestConfig) {
    return this.instance.patch<T>(urlPath, data, config);
  }

  public delete<T = any>(urlPath: string, config?: AxiosRequestConfig) {
    return this.instance.delete<T>(urlPath, config);
  }
}
