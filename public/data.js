// Places the planner knows (longitude, latitude) and the ideas that come with them.
// Prices, durations and closing days are the design's sample figures. They have not been checked.
const GEO = { Porto: [-8.61, 41.15], Lisbon: [-9.14, 38.72], Seville: [-5.98, 37.39], Granada: [-3.6, 37.18], Barcelona: [2.17, 41.39], Madrid: [-3.7, 40.42], Valencia: [-0.38, 39.47], Bilbao: [-2.93, 43.26], 'Córdoba': [-4.78, 37.89], Faro: [-7.93, 37.02], 'Málaga': [-4.42, 36.72], Salamanca: [-5.66, 40.97], 'San Sebastián': [-1.98, 43.32], 'Santiago de Compostela': [-8.54, 42.88], Zaragoza: [-0.88, 41.65] };
// s: parts of the day that work (0 morning, 1 afternoon, 2 evening). shut / only: weekdays, 0 = Sunday. long: takes morning and afternoon.
const IDEAS = {
  Porto: [
    { name: 'Livraria Lello', area: 'Baixa', h: 1, s: [0, 1], cost: 20, tix: true },
    { name: 'Port cellars in Gaia', area: 'Gaia', h: 2, s: [1], cost: 40, tix: true },
    { name: 'Sunset at Jardim do Morro', area: 'Gaia', h: 1, s: [2], out: true },
    { name: 'Bolhão market', area: 'Baixa', h: 1, s: [0], shut: [0] },
    { name: 'Serralves museum and park', area: 'Boavista', h: 3, s: [0, 1], cost: 48, tix: true },
    { name: 'Seafront walk in Foz', area: 'Foz', h: 2, s: [1], out: true },
  ],
  Lisbon: [
    { name: 'Jerónimos and Belém', area: 'Belém', h: 3, s: [0, 1], shut: [1], cost: 36, tix: true },
    { name: 'Day trip to Sintra', area: 'Sintra', h: 8, s: [0], long: true, out: true, cost: 60, tix: true },
    { name: 'Fado evening', area: 'Alfama', h: 3, s: [2] },
    { name: 'Feira da Ladra flea market', area: 'Alfama', h: 2, s: [0], only: [2, 6], out: true },
    { name: 'Sunset at Senhora do Monte', area: 'Graça', h: 1, s: [2], out: true },
    { name: 'Gulbenkian Museum', area: 'Avenidas Novas', h: 2, s: [0, 1], shut: [2], cost: 28, tix: true },
    { name: 'Beach afternoon in Cascais', area: 'Cascais', h: 4, s: [1], out: true, cost: 10 },
    { name: 'Shops and dinner at LX Factory', area: 'Belém', h: 3, s: [1, 2] },
  ],
  Seville: [
    { name: 'Real Alcázar', area: 'Santa Cruz', h: 3, s: [0, 1], cost: 32, tix: true },
    { name: 'Triana food walk', area: 'Triana', h: 3, s: [1, 2] },
    { name: 'Flamenco show', area: 'Triana', h: 2, s: [2], cost: 50, tix: true },
    { name: 'Plaza de España', area: 'Parque María Luisa', h: 1, s: [0, 2], out: true },
    { name: 'Fine Arts Museum', area: 'Centro', h: 2, s: [0, 1], shut: [1] },
  ],
  Granada: [
    { name: 'Alhambra', area: 'Alhambra', h: 4, s: [0, 1], out: true, cost: 44, tix: true },
    { name: 'Sunset at San Nicolás', area: 'Albaicín', h: 2, s: [2], out: true },
    { name: 'Arab baths', area: 'Albaicín', h: 2, s: [1, 2], cost: 90, tix: true },
    { name: 'Royal Chapel', area: 'Centro', h: 1, s: [0, 1], cost: 14, tix: true },
  ],
  Barcelona: [
    { name: 'Sagrada Família', area: 'Eixample', h: 2, s: [0, 1], cost: 52, tix: true },
    { name: 'Park Güell', area: 'Gràcia', h: 2, s: [0, 1], out: true, cost: 36, tix: true },
    { name: 'Vermouth in Gràcia', area: 'Gràcia', h: 2, s: [1, 2] },
    { name: 'Boqueria market', area: 'Las Ramblas', h: 1, s: [0], shut: [0] },
    { name: 'Barceloneta beach', area: 'Barceloneta', h: 3, s: [1], out: true },
    { name: 'Sunset at the Carmel bunkers', area: 'Carmel', h: 2, s: [2], out: true },
    { name: 'Picasso Museum', area: 'El Born', h: 2, s: [0, 1], shut: [1], cost: 28, tix: true },
  ],
};
Object.assign(IDEAS, {
  'Córdoba': [
    { name: 'Mezquita', area: 'Judería', h: 2, s: [0, 1], cost: 26, tix: true },
    { name: 'Flower patios of San Basilio', area: 'San Basilio', h: 2, s: [0, 1, 2], out: true },
  ],
  Madrid: [
    { name: 'Prado Museum', area: 'Retiro', h: 3, s: [0, 1], cost: 30, tix: true },
    { name: 'Rastro flea market', area: 'La Latina', h: 2, s: [0], only: [0], out: true },
  ],
  Valencia: [{ name: 'Paella by the Albufera', area: 'Albufera', h: 4, s: [1], out: true, cost: 50 }],
});
// Travel shown between two places until the person types their own.
const LEGS = { 'Porto>Lisbon': 'Train, 3 h', 'Lisbon>Seville': 'Bus, 6 h 30', 'Seville>Granada': 'Train, 2 h 45', 'Granada>Barcelona': 'Flight, 1 h 30' };
