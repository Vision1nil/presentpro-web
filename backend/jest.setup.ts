import 'dotenv/config';  // Loads from backend/.env

// Override only test-specific values
process.env.NODE_ENV = 'test';
process.env.PORT = '4001';
