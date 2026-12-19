import axios from 'axios';

export const TOKEN_KEY = 'messmate_token';
export const DEVICE_ID_KEY = 'messmate_device_id';

export function getDeviceId() {
    let deviceId = localStorage.getItem(DEVICE_ID_KEY);
    if (!deviceId) {
        deviceId =
            typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem(DEVICE_ID_KEY, deviceId);
    }
    return deviceId;
}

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
    config.headers['x-device-id'] = getDeviceId();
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
