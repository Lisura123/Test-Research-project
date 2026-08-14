import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

export function initializeBackend(): string {
  const message = `[Member 3 Backend] Server initialized in ${NODE_ENV} mode listening on port ${PORT}`;
  console.log(message);
  return message;
}

if (require.main === module) {
  initializeBackend();
}
