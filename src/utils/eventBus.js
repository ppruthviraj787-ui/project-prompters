/**
 * Simple Publish/Subscribe Event Bus
 * Used for cross-module communication
 */

const listeners = {};

export const EventBus = {
  on(event, callback) {
    if (!listeners[event]) listeners[event] = [];
    listeners[event].push(callback);
    return () => this.off(event, callback);
  },
  off(event, callback) {
    if (!listeners[event]) return;
    listeners[event] = listeners[event].filter(cb => cb !== callback);
  },
  emit(event, data) {
    if (!listeners[event]) return;
    listeners[event].forEach(cb => cb(data));
  },
  once(event, callback) {
    const unsub = this.on(event, (data) => {
      callback(data);
      unsub();
    });
  }
};
