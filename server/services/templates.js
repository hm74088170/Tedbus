// Localised notification templates. Placeholders: {name} {from} {to} {date} {time} {seats} {fare} {message}
const T = {
  booking_confirmation: {
    en: ["Booking confirmed", "Hi {name}, your booking from {from} to {to} on {date} (seats {seats}) is confirmed. Fare: INR {fare}."],
    hi: ["बुकिंग की पुष्टि हुई", "नमस्ते {name}, {date} को {from} से {to} की आपकी बुकिंग (सीट {seats}) पक्की हो गई है। किराया: INR {fare}।"],
    es: ["Reserva confirmada", "Hola {name}, tu reserva de {from} a {to} el {date} (asientos {seats}) está confirmada. Tarifa: INR {fare}."],
  },
  cancellation: {
    en: ["Booking cancelled", "Hi {name}, your booking from {from} to {to} on {date} has been cancelled."],
    hi: ["बुकिंग रद्द की गई", "नमस्ते {name}, {date} को {from} से {to} की आपकी बुकिंग रद्द कर दी गई है।"],
    es: ["Reserva cancelada", "Hola {name}, tu reserva de {from} a {to} el {date} ha sido cancelada."],
  },
  schedule_change: {
    en: ["Schedule change", "Hi {name}, the schedule of your trip {from} to {to} on {date} has changed. {message}"],
    hi: ["समय-सारणी में बदलाव", "नमस्ते {name}, {date} को {from} से {to} की आपकी यात्रा का समय बदल गया है। {message}"],
    es: ["Cambio de horario", "Hola {name}, el horario de tu viaje de {from} a {to} el {date} ha cambiado. {message}"],
  },
  journey_reminder: {
    en: ["Upcoming journey", "Hi {name}, reminder: your bus from {from} to {to} departs on {date} at {time}:00."],
    hi: ["आगामी यात्रा", "नमस्ते {name}, याद दिलाना: {from} से {to} की आपकी बस {date} को {time}:00 बजे रवाना होगी।"],
    es: ["Próximo viaje", "Hola {name}, recordatorio: tu autobús de {from} a {to} sale el {date} a las {time}:00."],
  },
  promotion: {
    en: ["{title}", "{message}"],
    hi: ["{title}", "{message}"],
    es: ["{title}", "{message}"],
  },
};

const SUPPORTED = ["en", "hi", "es"];

function fill(str, params) {
  return str.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined && params[k] !== null ? String(params[k]) : ""));
}

exports.SUPPORTED = SUPPORTED;
exports.render = (type, lang, params = {}) => {
  const tpl = T[type];
  if (!tpl) throw new Error("Unknown notification type " + type);
  const [title, body] = tpl[SUPPORTED.includes(lang) ? lang : "en"];
  return { title: fill(title, params).trim(), body: fill(body, params).trim() };
};
