import { io } from 'socket.io-client';

// Liga ao mesmo endereço de onde a página foi carregada
export const socket = io();
