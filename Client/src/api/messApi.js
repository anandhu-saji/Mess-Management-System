import axiosClient from './axiosClient.js';

export const loginUser = async ({ email, pin }) => {
    const { data } = await axiosClient.post('/auth/login', { email, pin });
    return data;
};

export const fetchGoogleConfig = async () => {
    const { data } = await axiosClient.get('/auth/google-config');
    return data;
};

export const loginWithGoogle = async (credential) => {
    const { data } = await axiosClient.post('/auth/google', { credential });
    return data;
};

export const fetchCurrentUser = async () => {
    const { data } = await axiosClient.get('/auth/me');
    return data;
};

export const fetchLoginLockStatus = async (email) => {
    const { data } = await axiosClient.post('/auth/lock-status', { email });
    return data;
};

export const sendForgotPinOtp = async (email) => {
    const { data } = await axiosClient.post('/auth/forgot-pin/send-otp', {
        email,
    });
    return data;
};

export const verifyForgotPinOtp = async ({ email, otp }) => {
    const { data } = await axiosClient.post('/auth/forgot-pin/verify-otp', {
        email,
        otp,
    });
    return data;
};

export const resetForgotPin = async ({ resetToken, newPin, confirmPin }) => {
    const { data } = await axiosClient.post('/auth/forgot-pin/reset', {
        resetToken,
        newPin,
        confirmPin,
    });
    return data;
};

export const getMembers = async (search = '', trashed = false) => {
    const params = {};
    if (search) params.search = search;
    if (trashed) params.trashed = true;
    const { data } = await axiosClient.get('/members', { params });
    return data;
};

export const createMember = async (payload) => {
    const { data } = await axiosClient.post('/members', payload);
    return data;
};

export const updateMember = async (id, payload) => {
    const { data } = await axiosClient.put(`/members/${id}`, payload);
    return data;
};

export const toggleBlockMember = async (id, blocked) => {
    const { data } = await axiosClient.patch(`/members/${id}/block`, {
        blocked,
    });
    return data;
};

export const deleteMember = async (id) => {
    const { data } = await axiosClient.delete(`/members/${id}`);
    return data;
};

export const restoreMember = async (id) => {
    const { data } = await axiosClient.patch(`/members/${id}/restore`);
    return data;
};
