import { createSlice, PayloadAction } from "@reduxjs/toolkit";

/**
 * The WorldAnvil token itself never reaches the browser: it lives in an
 * HttpOnly session cookie owned by the /api routes. The client only tracks the
 * status of that session.
 *
 * "unknown" is the initial state while the session is still being resolved, so
 * that the login form does not flash for signed-in users on every page load.
 */
export type SessionStatus = "unknown" | "authenticated" | "anonymous";

export type AuthState = {
  status: SessionStatus;
};

const initialState: AuthState = {
  status: "unknown",
};

export const authSlice = createSlice({
  name: "authState",
  initialState,
  reducers: {
    setSessionStatus(state, action: PayloadAction<SessionStatus>) {
      state.status = action.payload;
    },
    resetAuthState(state) {
      state.status = initialState.status;
    },
  },
});

export const { setSessionStatus, resetAuthState } = authSlice.actions;

export const selectSessionStatus = (state: { authState: AuthState }) =>
  state.authState.status;

export const selectIsAuthenticated = (state: { authState: AuthState }) =>
  state.authState.status === "authenticated";

export default authSlice.reducer;
