import * as defaultsRepository from './defaults.repository.js';

export async function getAllDefaults() {
  return defaultsRepository.findAll();
}
