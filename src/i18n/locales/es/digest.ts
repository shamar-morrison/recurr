import type en from '../en/digest';
import type { Strings } from '../types';

const digest: Strings<typeof en> = {
  notChanged: 'No se cambió el ajuste del resumen semanal. Inténtalo de nuevo.',
  notificationsOff: 'Las notificaciones están desactivadas',
  allowNotifications: 'Permite las notificaciones de Recurr para recibir un resumen semanal.',
  cantArrive: 'Tu resumen semanal no llegará hasta que permitas las notificaciones de Recurr.',
  turnOn: 'Activar notificaciones',
  hint: 'Una notificación con los cobros de la semana. Las semanas sin cobros se omiten.',
  day: 'DÍA',
  time: 'HORA',
  change: 'Cambiar',
  windowNote:
    'Antes del mediodía, el resumen cubre ese día y los seis siguientes. Después, cubre los siete días siguientes.',
  next: 'Próximo resumen: {{day}} a las {{time}}',
  skipped: 'No hay cobros esa semana, así que se omitirá.',
};
export default digest;
