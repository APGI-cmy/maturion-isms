// Offline test-run guard, not an OS security sandbox. No provider credentials are supplied.
const net = require('node:net');
const originalConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  let options = args[0];
  if (Array.isArray(options)) options = options[0];
  let host = typeof options === 'object' && options ? options.host : typeof args[1] === 'string' ? args[1] : undefined;
  const namedPipe = typeof options === 'string' && (options.startsWith('\\\\') || options.startsWith('/'));
  if (host && !['127.0.0.1', '::1', 'localhost'].includes(host) && !namedPipe) {
    const error = new Error('External network disabled for the free-checks offline test run');
    error.code = 'APGI_OFFLINE_TEST';
    throw error;
  }
  return originalConnect.apply(this, args);
};
