import axios from 'axios';

export const TOKEN_KEY = 'messmate_token';

const axiosClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api',
    headers: {
        'Content-Type': 'application/json',
    },
});

axiosClient.interceptors.request.use((config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

axiosClient.interceptors.response.use(
    (response) => response,
    (error) => {
        const isLoginRequest = error?.config?.url?.includes('/auth/login');
        if (error?.response?.status === 401 && !isLoginRequest) {
            localStorage.removeItem(TOKEN_KEY);
        }
        return Promise.reject(error);
    }
);

export default axiosClient;
