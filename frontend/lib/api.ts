export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export const API_ENDPOINTS = {
  // Auth
  LOGIN: `${API_BASE_URL}/api/login`,
  LOGIN_GOOGLE: `${API_BASE_URL}/api/login/google`,
  REGISTER_GOOGLE: `${API_BASE_URL}/api/register/google`,
  UPDATE_PROFILE: `${API_BASE_URL}/api/update/profile`,
  GET_HISTORY: (id: string) => `${API_BASE_URL}/api/history/${id}`,
};
