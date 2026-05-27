import { Service } from 'node-windows';
import * as path from 'path';

// Definir el servicio
const svc = new Service({
  name: 'Integrator',
  script: path.join(__dirname, 'main.js'),
});

// Evento de desinstalación exitosa
svc.on('uninstall', () => {
  console.log('Servicio desinstalado correctamente.');
});

// Desinstalar el servicio
svc.uninstall();