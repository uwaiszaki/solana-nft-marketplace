use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint};

use crate::state::Listing;
use crate::errors::ErrorCode;

pub fn update_listing(
    ctx: Context<UpdateListing>,
    _listing_id: u8,
    is_active: Option<bool>,
    amount_requested: Option<u64>,
    amount_offered: Option<u64>,
) -> Result<()> {
    let listing = &mut ctx.accounts.listing;

    require!(
        is_active.is_some() || amount_requested.is_some() || amount_offered.is_some(),
        ErrorCode::NoFieldsToUpdate
    );

    if let Some(is_active_val) = is_active {
        listing.is_active = is_active_val;
    }
    if let Some(amount_requested_val) = amount_requested {
        listing.amount_requested = amount_requested_val;
    }
    if let Some(amount_offered_val) = amount_offered {
        listing.amount_offered = amount_offered_val;
    }

    listing.updated_at = Clock::get()?.unix_timestamp;

    Ok(())
}

#[derive(Accounts)]
#[instruction(listing_id: u8)]
pub struct UpdateListing<'info> {
    seller: Signer<'info>,

    #[account(
        mut,
        seeds = [
            b"listing",
            seller_token_mint.key().as_ref(),
            payment_token_mint.key().as_ref(),
            seller.key().as_ref(),
            &listing_id.to_le_bytes()
        ],
        bump = listing.bump
    )]
    listing: Account<'info, Listing>,

    seller_token_mint: InterfaceAccount<'info, Mint>,

    payment_token_mint: InterfaceAccount<'info, Mint>,
}