import axios from "axios";

function requestFreshToken() {
  return new Promise((resolve) => {
    const id = Math.random().toString(36).slice(2);
    const onMessage = (event) => {
      const data = event.data;
      if (!data || data.type !== "TOKEN" || data.id !== id) {
        return;
      }
      self.removeEventListener("message", onMessage);
      clearTimeout(timeout);
      resolve(data.token || null);
    };
    const timeout = setTimeout(() => {
      self.removeEventListener("message", onMessage);
      resolve(null);
    }, 8000);
    self.addEventListener("message", onMessage);
    self.postMessage({ type: "REFRESH_TOKEN", id });
  });
}

export function installWorkerAuth() {
  if (axios.__seven23WorkerAuth) {
    return;
  }
  axios.__seven23WorkerAuth = true;
  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      const config = error && error.config;
      const status = error && error.response ? error.response.status : 0;
      if (!config || config.__retried || status !== 401) {
        return Promise.reject(error);
      }
      config.__retried = true;
      return requestFreshToken().then((token) => {
        if (!token) {
          return Promise.reject(error);
        }
        config.headers = config.headers || {};
        config.headers.Authorization = "Bearer " + token;
        return axios(config);
      });
    }
  );
}
