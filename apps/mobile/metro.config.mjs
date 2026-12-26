import { getDefaultConfig } from 'expo/metro-config';
import { withUniwindConfig } from 'uniwind/metro';

// Uniwind must be the outermost wrapper.
export default withUniwindConfig(getDefaultConfig(import.meta.dirname), {
  cssEntryFile: './src/global.css',
  dtsFile: './src/uniwind-types.d.ts',
});
