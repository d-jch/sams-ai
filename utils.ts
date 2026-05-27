import { createDefine } from "fresh";

export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  permissions: string[];
}

export interface Session {
  id: string;
  user: User;
  expiresAt: Date;
}

export interface State {
  requestId?: string;
  user?: User;
  session?: Session;
}

export const define = createDefine<State>();
