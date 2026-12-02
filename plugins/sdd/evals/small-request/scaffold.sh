#!/usr/bin/env bash
set -euo pipefail
git init -q -b main
cat > package.json <<'JSON'
{ "name": "shop-api", "version": "1.0.0", "type": "module",
  "scripts": { "test": "node --test" } }
JSON
mkdir -p src test .claude
cat > src/products.js <<'JS'
const products = [];

export function createProduct(name, price) {
  const product = { id: products.length + 1, name, price };
  products.push(product);
  return product;
}
JS
cat > test/products.test.js <<'JS'
import { test } from "node:test";
import assert from "node:assert/strict";
import { createProduct } from "../src/products.js";

test("createProduct assigns an id", () => {
  assert.equal(createProduct("Lamp", 10).id, 1);
});
JS
cat > .claude/sdd.json <<'JSON'
{ "models": { "explorer": "sonnet" }, "review": { "local": "none", "security": "never" } }
JSON
git add -A && git -c user.email=eval@example.com -c user.name=eval commit -qm "init"
