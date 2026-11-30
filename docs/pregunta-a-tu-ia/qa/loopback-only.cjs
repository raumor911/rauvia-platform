// QA: fuerza que el servidor escuche solo en loopback (entorno protegido, no expuesto en la red local).
const net = require('node:net');
const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (...args) {
  if (typeof args[0] === 'number' && typeof args[1] === 'string') args[1] = '127.0.0.1';
  return listen.apply(this, args);
};
