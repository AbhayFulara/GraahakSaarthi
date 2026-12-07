const { app } = require('../server');

// Map router layers to their explicit mount paths from server.js
const MOUNT_PATHS = [
  { name: 'authRoutes', path: '/api/auth' },
  { name: 'caseRoutes', path: '/api/cases' },
  { name: 'legalRoutes', path: '/api/legal' },
  { name: 'routeEngineRoutes', path: '/api/route-engine' },
  { name: 'journeyRoutes', path: '/api/journey' },
  { name: 'dashboardRoutes', path: '/api/dashboard' },
  { name: 'simulatorRoutes', path: '/api/simulator' },
  { name: 'preparationRoutes', path: '/api/preparation' },
  { name: 'fraudTriageRoutes', path: '/api/fraud-triage' },
];

function listAllEndpoints() {
  const endpoints = [];
  const stack = app.router.stack;

  let routerIndex = 0;

  stack.forEach((layer) => {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods).map((m) => m.toUpperCase());
      methods.forEach((method) => {
        endpoints.push({
          method,
          path: layer.route.path,
          mount: '',
          routePath: layer.route.path,
        });
      });
    } else if (layer.name === 'router' && layer.handle && layer.handle.stack) {
      // Find the mount path by examining layer.regexp or mount array
      let mount = '';
      if (layer.regexp) {
        // Express converts '/api/auth' to /^\/api\/auth\/?(?=\/|$)/i
        const str = layer.regexp.toString();
        const m = str.match(/^\/\^\\(\/[a-z0-9\-_]+(?:\\[\/][a-z0-9\-_]+)*)/i);
        if (m) {
          mount = m[1].replace(/\\\//g, '/').replace(/\\/g, '');
        }
      }

      if (!mount && routerIndex < MOUNT_PATHS.length) {
        mount = MOUNT_PATHS[routerIndex].path;
      }
      routerIndex++;

      layer.handle.stack.forEach((subLayer) => {
        if (subLayer.route) {
          const methods = Object.keys(subLayer.route.methods).map((m) => m.toUpperCase());
          methods.forEach((method) => {
            const subPath = subLayer.route.path === '/' ? '' : subLayer.route.path;
            const fullPath = (mount + subPath).replace(/\/+/g, '/');
            endpoints.push({
              method,
              path: fullPath,
              mount,
              routePath: subLayer.route.path,
              stackNames: subLayer.route.stack.map((s) => s.name || 'anonymous'),
            });
          });
        }
      });
    }
  });

  return endpoints;
}

const all = listAllEndpoints();
console.log('TOTAL REGISTERED ROUTES:', all.length);
all.forEach((e, idx) => {
  console.log(`${idx + 1}. [${e.method}] ${e.path} (Mount: ${e.mount || '/'}, SubPath: ${e.routePath}) -> Handlers: ${e.stackNames ? e.stackNames.join(', ') : 'inline'}`);
});
