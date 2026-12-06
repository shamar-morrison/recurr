import type en from '../en/auth';
import type { Strings } from '../types';

const auth: Strings<typeof en> = {
  missingTitle: 'Faltan datos',
  missingBody: 'Escribe tu correo y tu contraseña para continuar.',
  invalidEmailTitle: 'Correo no válido',
  invalidEmailBody: 'Escribe un correo electrónico válido.',
  welcome: 'Te damos la bienvenida a Recurr',
  subtitle: 'Inicia sesión para sincronizar tus suscripciones en todos tus dispositivos.',
  email: 'Correo electrónico',
  password: 'Contraseña',
  hidePassword: 'Ocultar contraseña',
  showPassword: 'Mostrar contraseña',
  continueEmail: 'Continuar con correo',
  continueGoogle: 'Continuar con Google',
  agreeStart: 'Al continuar, aceptas nuestros',
  terms: 'Términos del servicio',
  and: 'y la',
  privacy: 'Política de privacidad',
  agreeEnd: '.',
  or: 'o',
};
export default auth;
