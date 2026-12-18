import { createLogger, defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const stripEmojis = (msg) =>
    typeof msg === 'string'
        ? msg.replace(
              /[\u2728\p{Emoji_Presentation}\p{Extended_Pictographic}]\s*/gu,
              ''
          )
        : msg;

const baseLogger = createLogger();
const customLogger = {
    get hasWarned() {
        return baseLogger.hasWarned;
    },
    clearScreen(type) {
        baseLogger.clearScreen(type);
    },
    hasErrorLogged(error) {
        return baseLogger.hasErrorLogged(error);
    },
    info(msg, options) {
        baseLogger.info(stripEmojis(msg), options);
    },
    warn(msg, options) {
        baseLogger.warn(stripEmojis(msg), options);
    },
    warnOnce(msg, options) {
        baseLogger.warnOnce(stripEmojis(msg), options);
    },
    error(msg, options) {
        baseLogger.error(stripEmojis(msg), options);
    },
};

export default defineConfig({
    customLogger,
    plugins: [react()],
    server: {
        port: 5173,
        proxy: {
            '/api': {
                target: 'http://localhost:5000',
                changeOrigin: true,
            },
        },
    },
});
