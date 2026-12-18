import axiosClient from './axiosClient.js';

export const loginUser = async ({ email, pin }) => {
    const { data } = await axiosClient.post('/auth/login', { email, pin });
    return data;
};

export const fetchCurrentUser = async () => {
    const { data } = await axiosClient.get('/auth/me');
    return data;
};

export const getMembers = async (search = '') => {
    const params = search ? { search } : {};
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

export const deleteMember = async (id) => {
    const { data } = await axiosClient.delete(`/members/${id}`);
    return data;
};
