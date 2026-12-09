// Configuración de Metro para el monorepo (npm workspaces).
const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Vigila el monorepo para detectar cambios en packages/shared.
config.watchFolders = [workspaceRoot];

// Resuelve primero las dependencias del app y luego las del workspace.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

module.exports = config;
