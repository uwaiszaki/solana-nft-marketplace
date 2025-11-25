mod instructions;
mod state;
mod errors;
mod constants;

use anchor_lang::prelude::*;

use instructions::*;

declare_id!("DXw5TdqzfN3zmui72nC74hcg9Rmn61tLBBAuDRttS4Y7");

#[program]
pub mod nft_market_place {
    use super::*;

    pub fn initialize_marketplace(ctx: Context<Initialize>, fee_basic_points: u16) -> Result<()> {
        msg!("Marked Place initialized: {:?}", ctx.program_id);
        instructions::initialize_marketplace(ctx, fee_basic_points)
    }

    pub fn list_token(
        ctx: Context<List>, listing_id: u8, amount_offered: u64,
        amount_requested: u64
    ) -> Result<()> {
        msg!("list_token called: {:?}", ctx.program_id);
        instructions::list_token(ctx, listing_id, amount_offered, amount_requested)
    }

    pub fn update_listing(
        ctx: Context<UpdateListing>,
        listing_id: u8,
        is_active: Option<bool>,
        amount_requested: Option<u64>,
        amount_offered: Option<u64>,
    ) -> Result<()> {
        msg!("update_listing called: {:?}", ctx.program_id);
        instructions::update_listing(ctx, listing_id, is_active, amount_requested, amount_offered)
    }

    pub fn purchase_listing(ctx: Context<PurchaseListing>) -> Result<()> {
        msg!("purchase_listing called: {:?}", ctx.program_id);
        instructions::purchase_listing(ctx)
    }
}
