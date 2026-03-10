export interface TwitterUser {
  id: string;
  username: string;
  name: string;
  avatar?: string | null;
}

export interface TwitterTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

export interface TwitterUserResponse {
  data: {
    id: string;
    name: string;
    username: string;
    profile_image_url?: string | null;
  };
}

export interface OAuthState {
  state: string;
  codeVerifier: string;
  createdAt: number;
  redirectUri: string;
  isLocal: boolean;
}
