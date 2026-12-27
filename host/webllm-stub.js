export class WebWorkerMLCEngineHandler {
  constructor() {}
}

export function CreateMLCEngine() {
  return Promise.reject(new Error("On-device AI is not included in Seven23."));
}

export function CreateWebWorkerMLCEngine() {
  return Promise.reject(new Error("On-device AI is not included in Seven23."));
}
