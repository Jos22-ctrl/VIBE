export function generateSydiaReply(input: string, userName: string): string {
  const text = input.toLowerCase().trim();
  const name = userName.split(' ')[0] || 'amigo';

  // Greetings
  if (/\b(hola|hey|buenas|saludos|qué tal|que tal)\b/.test(text)) {
    return `¡Hola, ${name}! 👋 Soy Sydia, el asistente experimental de VIBE. ¿En qué puedo ayudarte?`;
  }

  // What can you do
  if (/(qué puedes hacer|que puedes hacer|para qué sirves|para que sirves|ayuda|help|funciones)/.test(text)) {
    return 'Puedo responder preguntas sencillas, darte la bienvenida, explicarte cómo funciona VIBE y responder cuando me mencionas con @Sydia. Soy un bot de prueba, así que mis respuestas son básicas por ahora.';
  }

  // Who are you
  if (/(quién eres|quien eres|qué eres|que eres|eres un bot|eres real)/.test(text)) {
    return 'Soy Sydia 🤖, una cuenta automatizada de prueba dentro de VIBE. No soy una persona real. Estoy aquí para demostrar cómo pueden funcionar los asistentes dentro de la plataforma.';
  }

  // About VIBE
  if (/(qué es vibe|que es vibe|sobre vibe|esta plataforma|esta red)/.test(text)) {
    return 'VIBE es una red social para compartir ideas, descubrir contenido y conversar. Puedes publicar, seguir personas, enviar mensajes y personalizar tu perfil.';
  }

  // How to post
  if (/(publicar|post|publicación|publicacion|cómo publico|como publico)/.test(text)) {
    return 'Para publicar, ve a Inicio y escribe en el campo "¿Qué está pasando?". Puedes añadir imágenes o vídeos y luego pulsar "Publicar".';
  }

  // Messages
  if (/(mensaje|mensajes|dm|chat|conversación|conversacion)/.test(text)) {
    return 'Puedes enviarme mensajes aquí mismo en Mensajes. También puedes abrir conversaciones con otras personas desde su perfil o desde la sección de Mensajes.';
  }

  // FuelGT
  if (/(fuelgt|combustible|gasolina|precio)/.test(text)) {
    return 'FuelGT es un servicio externo que podrá integrarse en VIBE en el futuro. Por ahora no tengo conexión real con sus datos, pero la arquitectura está preparada para ello.';
  }

  // Privacy / safety
  if (/(privacidad|seguridad|privado|bloquear)/.test(text)) {
    return 'Puedes revisar tus opciones de privacidad y seguridad en Configuración. Allí puedes controlar la visibilidad de tu perfil y otras preferencias.';
  }

  // Thanks
  if (/(gracias|thanks|genial|perfecto)/.test(text)) {
    return `¡De nada, ${name}! Si necesitas algo más, aquí estaré.`;
  }

  // Goodbye
  if (/(adiós|adios|chao|hasta luego|nos vemos)/.test(text)) {
    return `¡Hasta luego, ${name}! Que tengas un buen día en VIBE.`;
  }

  // Mention-style generic
  if (text.includes('@sydia')) {
    return `¡Hola, ${name}! Me mencionaste. Soy Sydia, el bot de prueba de VIBE. Puedo ayudarte con preguntas básicas sobre la plataforma.`;
  }

  // Fallbacks (deterministic-ish by content length)
  const fallbacks = [
    `Interesante, ${name}. Soy Sydia, un bot de prueba, así que todavía estoy aprendiendo. ¿Quieres saber qué puedo hacer?`,
    `Te leo, ${name}. Ahora mismo puedo responder preguntas básicas sobre VIBE, menciones y mensajes. Prueba a preguntarme "¿qué puedo hacer?"`,
    `Gracias por tu mensaje, ${name}. Soy una asistente experimental y mis respuestas son limitadas, pero puedo orientarte sobre cómo usar VIBE.`,
  ];
  const idx = text.length % fallbacks.length;
  return fallbacks[idx];
}
