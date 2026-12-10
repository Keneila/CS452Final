/* The phone app reuses the website's model, services, DAOs and presenters from ../src, which is
   outside this project, so Metro has to watch that folder too. Nothing in ../src imports npm
   packages, so no extra node_modules paths are needed. */
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders || []), path.resolve(__dirname, '../src')];

module.exports = config;
