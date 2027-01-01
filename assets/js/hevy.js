/**
 * @file Connects the button on the pages about Hevy.
 */
import { config } from './config.js';
import { byId } from './ui/dom.js';
import { connectHevy } from './ui/hevyConnection.js';

const button = byId('connect-hevy');
button.disabled = !config.hevyClientId;
button.addEventListener('click', connectHevy);
