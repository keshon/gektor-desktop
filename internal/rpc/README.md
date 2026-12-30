# RPC

Start owns the GEKTOR subprocess. Call matches replies by numeric ID.
Events share stdout and are delivered in order even when they carry an ID.
Close ends stdin and waits for process exit. See the sibling GEKTOR
docs/reference/rpc.md for the wire contract.
