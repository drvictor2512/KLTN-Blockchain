# ContractRegistry — Polygon Amoy

Deployment/setup instructions: [HUONG_DAN_POLYGON_AMOY.md](../HUONG_DAN_POLYGON_AMOY.md).

Configure a dedicated testnet wallet in local `.env` using `.env.example`; never use public Hardhat keys. Amoy uses Chain ID `80002` and test POL. No contract has been deployed merely by adding this configuration.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run check:amoy
# After checking readiness and setting AMOY_DEPLOY_CONFIRM=true locally:
npm.cmd run deploy:amoy
```

The deploy script refuses mainnet and emits a public deployment record plus backend configuration. Set `AMOY_REGISTRY_ADDRESS` after deployment to inspect the existing registry and avoid accidental duplicate deployments. Keep private keys out of deployment records, frontend, Git and chat.
