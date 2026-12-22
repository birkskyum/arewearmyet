// Use the same three lists as the detail routes, including machines without a test report.
import { googlePageModels, nvidiaPageModels, pageModels } from './checks';
import { GENERATION, type Model, type NvidiaModel } from './labels';

export const modelPages = [...pageModels(), ...googlePageModels(), ...nvidiaPageModels()]
  .sort((a, b) => a.vendor.localeCompare(b.vendor, 'en') || a.name.localeCompare(b.name, 'en', { numeric: true }));

// Some names, such as HP OmniBook X 14, are sold with different processors.
export function modelName(model: Model | NvidiaModel) {
  const name = `${model.vendor} ${model.name}`;
  const others = modelPages.filter((m) => m.id !== model.id && m.vendor === model.vendor && m.name === model.name);
  if (!others.length) return name;
  const sameChip = others.some((m) => m.generation === model.generation);
  return `${name} (${sameChip ? model.modelNumbers?.[0] ?? model.id : GENERATION[model.generation]})`;
}
