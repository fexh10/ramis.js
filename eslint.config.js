import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettier from 'eslint-config-prettier/flat'
import hooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist', 'coverage', 'docs']),
  js.configs.recommended,
  tseslint.configs.recommended,
  hooks.configs.flat.recommended,
  { rules: { '@typescript-eslint/consistent-type-imports': 'error' } },
  prettier,
])
