# Solana NFT Marketplace

A decentralized NFT marketplace built on Solana using the Anchor framework.

## Features

- **Initialize Marketplace**: Set up a marketplace with configurable fee structure
- **List Tokens**: List NFTs for sale with specified amounts
- **Update Listings**: Modify listing prices, quantities, or activate/deactivate listings
- **Purchase Listings**: Buy listed NFTs with automated fee collection

## Tech Stack

- **Solana**: Blockchain platform
- **Anchor**: Rust framework for Solana programs
- **TypeScript**: Testing and deployment scripts

## Project Structure

```
programs/nft-market-place/src/
├── instructions/        # Program instructions
│   ├── initialize.rs
│   ├── list_token.rs
│   ├── update_listing.rs
│   └── purchase_listing.rs
├── state/              # Account structures
│   ├── global_config.rs
│   └── listing.rs
├── errors.rs           # Custom error definitions
└── lib.rs             # Program entry point
```

## Prerequisites

- Rust and Cargo
- Solana CLI
- Anchor CLI (v0.32.1+)
- Node.js and npm/yarn

## Build & Deploy

```bash
# Install dependencies
npm install

# Build the program
anchor build

# Run tests
anchor test

# Deploy to devnet
anchor deploy --provider.cluster devnet
```

## Program Instructions

### Initialize Marketplace
```rust
initialize_marketplace(fee_basic_points: u16)
```
Sets up the marketplace with a fee structure (in basis points).

### List Token
```rust
list_token(listing_id: u8, amount_offered: u64, amount_requested: u64)
```
Creates a new listing for an NFT.

### Update Listing
```rust
update_listing(listing_id: u8, is_active: Option<bool>, 
               amount_requested: Option<u64>, amount_offered: Option<u64>)
```
Modifies an existing listing's parameters.

### Purchase Listing
```rust
purchase_listing()
```
Executes a purchase transaction for a listed NFT.

## License

ISC
