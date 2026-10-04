import { initializeBackend } from '../index';

describe('Member 3 Backend Initializer', () => {
  it('should return initialization status string', async () => {
    const status = await initializeBackend();
    expect(status).toContain('[Member 3 Backend]');
  }, 15000);
});
