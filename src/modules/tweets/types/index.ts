export interface TweetMedia {
  type: 'image' | 'video' | 'audio';
  url: string;
}

export * from './feed.types';

export { TweetType } from '@shared/constants';
