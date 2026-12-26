// Configuración de la maqueta. En la etapa 2 estas rutas pasan a ser la URL del Google Sheet.
export const CONFIG = {
  archivoDeptos: 'data/deptos.sample.csv',
  archivoConserjes: 'data/conserjes.sample.json',
  // Días sin retirar para marcar un paquete como "atrasado" (ámbar) y "muy atrasado" (rojo)
  diasAtrasado: 3,
  diasMuyAtrasado: 7,
  // Horas máximas que dura una sesión antes de pedir iniciar turno otra vez (turno de 8 h + margen)
  horasMaxSesion: 12,
};
