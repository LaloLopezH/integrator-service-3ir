import { Service } from 'node-windows';

const svc = new Service({
  name: 'Integrator',
  description: 'Integrator service that receives Kisoft frames and sends them to the api of integrator',
  script: require('path').join(__dirname, 'main.js'),
  logpath: require('path').join(__dirname, 'logs'),
  nodeOptions: ['--harmony', '--max_old_space_size=4096'],
  //wait: 2,
  //grow: 0.5,
  //maxRetries: 3
});

svc.on('install', () => {
  console.log('Servicio instalado');
  svc.start();
});

svc.on('alreadyinstalled', () => {
    console.log('El servicio ya está instalado.');
});

svc.on('start', () => {
    console.log('Servicio iniciado correctamente.');
});

svc.on('error', (err) => {
    console.error('Error en el servicio:', err);
});

svc.on('uninstall', () => {
  console.log('Servicio desinstalado');
});

if (process.argv.includes('--uninstall')) {
  svc.uninstall();
} else {
  svc.install();
}