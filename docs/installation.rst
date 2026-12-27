.. installation:

Installation
============

.. code:: shell

    git clone git@github.com:sebastienbarbier/seven23.git

npm install
-----------

.. code:: shell

    npm install

Run devserver
-------------

.. code:: shell

    npm start

The app itself is served on port 3000. Shellui sign-in needs the fullscreen host as well:

.. code:: shell

    npm run start:host

The host listens on port 4173 and loads the app.

Self-hosting with Shellui Identity
-----------------------------------

Seven23 v3 runs beside Shellui Identity (``shellui/identity-service``). Use Docker Compose to start Identity, the Seven23 API, and this web app. The API ``GET /api/init`` response must include ``shellui.identity_url``, optional ``shellui.company_id`` (null for a self-hosted Identity), and ``shellui.admin_url``. The browser uses those values, so ``identity_url`` has to be reachable from the browser. Switching server in the app reloads the host with that Identity. See the repository ``README.md`` for an example Compose file.