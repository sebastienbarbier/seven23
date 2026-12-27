Build and deployment
=====================

Build static files from source
-------------------------------

This process bundles js, css, and html as static stand-alone files.

.. code:: shell

  npm run build

Those can be served by any static file server without any dependencies.

The production build writes the Shellui fullscreen host to ``build/index.html`` and the Seven23 app to ``build/app/``. ``/login`` and ``/login/callback`` belong to the host. Deep links such as ``/dashboard`` stay on the host, which loads the app. Static hosts should fall back to ``index.html`` for unknown paths, and to ``build/app/index.html`` for paths under ``/app/``.


Deploy using Docker
-------------------

The project includes Docker and docker-compose files for deployment.

Build and run it directly with docker-compose:

.. code:: shell

  docker-compose up


Or build the container...

.. code:: shell

  docker build -t seven23 .

...and run it:

.. code:: shell

  docker run -p 80:80 -ti seven23
