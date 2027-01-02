import type { BaseEvent } from '../events/event.js';

/** The user connected Planta, or connected it again. */
export interface PlantaConnectedEvent extends BaseEvent {
  name: 'planta.connected';
}

/** Planta stopped accepting the connection. */
export interface PlantaRejectedEvent extends BaseEvent {
  name: 'planta.rejected';
}

export const plantaConnectedEvent = (): PlantaConnectedEvent => ({
  name: 'planta.connected',
  data: {},
});

export const plantaRejectedEvent = (): PlantaRejectedEvent => ({
  name: 'planta.rejected',
  data: {},
});
