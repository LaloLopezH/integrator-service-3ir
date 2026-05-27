import { OnModuleInit, Injectable, OnModuleDestroy } from '@nestjs/common';
import { createServer, Server, Socket } from 'net';
import * as iconv from 'iconv-lite';
import { ReturnService } from 'src/return/return.service';
import { LoggerAppService } from './logger-service';
import { CycleCountService } from 'src/cyclecount/cyclecount.service';

@Injectable()
export class TcpListenerService implements OnModuleInit, OnModuleDestroy {
  private server: Server;
  private clientSocket: Socket | null = null;
  private buffer = '';
  private readonly host: string = process.env.TCP_HOST_TO_SEND ?? '0.0.0.0';
  private readonly port: number = +(process.env.KISOFT_OUT_PORT ?? 4000);
  private delimiter = '\r';
  private isServerStarted = false;

  constructor(private readonly returnService: ReturnService,
              private readonly cycleCountService: CycleCountService,
              private readonly logger: LoggerAppService
  ){}

  onModuleInit() {
    this.logger.error(`***onModuleInit***`);
    this.startTcpServer();
  }

  private startTcpServer() {
    if (this.isServerStarted) return;

    this.server = createServer((socket: Socket) => {
      this.logger.error(`Cliente conectado desde ${socket.remoteAddress}:${socket.remotePort}`);

      // Si ya había un cliente conectado, se cierra
      if (this.clientSocket) {
        this.logger.warn(`Ya existía una conexión activa. Cerrando conexión anterior.`);
        this.clientSocket.destroy();
      }
      
      this.clientSocket = socket;
      this.buffer = '';
      socket.setKeepAlive(true, 10000);

      //this.logger.log(`Cliente conectado desde ${socket.remoteAddress}:${socket.remotePort}`);
      this.setupSocketListeners(socket,  `${socket.remoteAddress}:${socket.remotePort}`);
    });

    this.server.listen(this.port, this.host, () => {
      this.isServerStarted = true;
      this.logger.error(`Servidor TCP escuchando en ${this.host}:${this.port}`);
    });

    this.server.on('error', (err) => {
      this.logger.error(`Error en el servidor  TCP:${err.message}`);
      // Reinicia el servidor si se cerró
      setTimeout(() => this.restartTcpServer(), 3000);
    });

    this.server.on('close', () => {
      this.logger.error('Servidor TCP cerrado inesperadamente');
      this.isServerStarted = false;
      setTimeout(() => this.restartTcpServer(), 3000);
    });
  }

  private restartTcpServer() {
    this.logger.error('Reiniciando servidor TCP...');
    this.startTcpServer();
  }

  private setupSocketListeners(socket: Socket, clientId: string) {
    socket.setEncoding('binary');

    socket.on('data', async (data: string) => {
      console.log("data", data);
      this.logger.error("data", data);
      this.buffer += data;      
      let index: number;

      console.log("Buffer", Buffer);
      console.log("this.buffer.indexOf(this.delimiter)", this.buffer.indexOf(this.delimiter));

      while ((index = this.buffer.indexOf(this.delimiter)) >= 0) {
        const raw = this.buffer.slice(0, index);
        this.buffer = this.buffer.slice(index + 1);

        console.log("Buffer", Buffer);

        const message = iconv.decode(Buffer.from(raw, 'binary'), 'ISO-8859-15').trim();
        console.log(`[${clientId}] Trama recibida: "${message}"`);
        this.logger.error(`[${clientId}] Trama recibida: "${message}"`);

        await this.handleMessage(message, socket, clientId);
      }
    });

    socket.on('end', () => {
      this.logger.error(`[${clientId}] El cliente cerró la conexión (FIN recibido)`);
    });

    socket.on('close', () => {
      this.logger.error(`[${clientId}] Conexión TCP cerrada`);
      this.clientSocket = null;
    });

    socket.on('error', (err) => {
      this.logger.error(`[${clientId}] Error en la conexión TCP:${err.message}`);
      this.clientSocket = null;
      socket.destroy(); // asegura limpieza
    });
  }

  private async handleMessage(message: string, socket: Socket, clientId: string) {
    let response = '';

    if (message == '000083HR') {
      response = '000104HR00';

      const formattedResponse = `\n${response}\r`;
      const encoded = iconv.encode(formattedResponse, 'ISO-8859-15');

      socket.write(encoded.toString('binary'), () => {
        this.logger.error(`[${clientId}] Respuesta de heartbeat: "${formattedResponse.trim()}"`);
      });
    } else {
      try
      {
        if(message.trimStart().substring(5, 8) == '32R') {
          try
          {
            var res = await this.returnService.sendTramaReturnApi(message);

            if(res == true) {
              response = '0001042R00';
              await this.replyTrama(socket, response, clientId);
            }
          }
          catch (error) {
              this.logger.error(`[${clientId}] Error al llamar al servicio return desde tcp listener service ${JSON.stringify(error, null, 2)}`);
          }
        }
        else if (message.trimStart().substring(5, 8) == '3IR') {
          try 
          {
            var resp = await this.cycleCountService.procesaTrama(message);

            if(resp == true) {
              response = '000104IR00';
              await this.replyTrama(socket, response, clientId);
            }
            else {
              response = '000104IR99';
              await this.replyTrama(socket, response, clientId);
            }
          }
          catch (error) {
              this.logger.error(`[${clientId}] Error al llamar al servicio cyclecount desde tcp listener service ${JSON.stringify(error, null, 2)}`);
          }
          
        }
      }
      catch (error) {
          this.logger.error(`[${clientId}] Error al llamar al desde tcp listener service ${JSON.stringify(error, null, 2)}`);
      }
    }
  }

  async replyTrama(socket: Socket, response: string, clientId: string) {
    const formattedResponse = `\n${response}\r`;
    const encoded = iconv.encode(formattedResponse, 'ISO-8859-15');

    socket.write(encoded.toString('binary'), () => {
      this.logger.error(`[${clientId}] Respuesta de trama procesada: "${formattedResponse.trim()}"`);
    });
  }

  onModuleDestroy() {
    this.logger.error('Cerrando servidor TCP...');
    this.clientSocket?.destroy();
    this.server?.close(() => {
      this.logger.error('Servidor TCP cerrado');
    });
  }
}