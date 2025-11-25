use anchor_lang::prelude::*;
use anchor_spl::{
    token_interface::{TokenAccount, Mint, TokenInterface, transfer_checked, TransferChecked}
};

use crate::state::Listing;

// seller
// seller token_mint
// seller ata
// payment_mint
// seller_payment_ata

// Listing account -> Storing the price, seller, status
// escrow_token_account

pub fn list_token(ctx: Context<List>, listing_id: u8, amount_offered: u64, amount_requested: u64) -> Result<()> {
    let listing = &mut ctx.accounts.listing;
    let seller = &ctx.accounts.seller;
    let clock: Clock = Clock::get()?;

    listing.listing_id = listing_id;
    listing.seller = seller.key();
    listing.amount_offered = amount_offered;
    listing.amount_requested = amount_requested;
    listing.token_mint = ctx.accounts.seller_token_mint.key();
    listing.payment_mint = ctx.accounts.payment_token_mint.key();
    listing.is_active = true;
    listing.bump = ctx.bumps.listing;
    listing.escrow_bump = ctx.bumps.listing_escrow;
    listing.created_at = clock.unix_timestamp;
    listing.updated_at = clock.unix_timestamp;

    // Transfer seller's tokens to escrow
    let transfer_accounts = TransferChecked {
        from: ctx.accounts.seller_token_ata.to_account_info(),
        to: ctx.accounts.listing_escrow.to_account_info(),
        authority: ctx.accounts.seller.to_account_info(),
        mint: ctx.accounts.seller_token_mint.to_account_info()
    };
    let transfer_ctx = CpiContext::new(
        ctx.accounts.token_program.to_account_info(),
        transfer_accounts
    );
    transfer_checked(
        transfer_ctx,
        amount_offered,
        ctx.accounts.seller_token_mint.decimals
    )?;

    Ok(())
}

#[derive(Accounts)]
#[instruction(listing_id: u8)]
pub struct List<'info> {
    #[account(mut)]
    pub seller: Signer<'info>,

    #[account(
        init,
        payer = seller,
        seeds = [
            b"listing",
            seller_token_mint.key().as_ref(),
            payment_token_mint.key().as_ref(),
            seller.key().as_ref(),
            &listing_id.to_le_bytes()
        ],
        bump,
        space = 8 + Listing::INIT_SPACE
    )]
    pub listing: Account<'info, Listing>,

    #[account(
        init,
        payer = seller,
        seeds = [
            b"listing_vault",
            listing.key().as_ref(),
        ],
        bump,
        token::mint = seller_token_mint,
        token::authority = listing,
        token::token_program = token_program
    )]
    pub listing_escrow: InterfaceAccount<'info, TokenAccount>,

    pub seller_token_mint: InterfaceAccount<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = seller_token_mint,
        associated_token::authority = seller,
        associated_token::token_program = token_program
    )]
    pub seller_token_ata: InterfaceAccount<'info, TokenAccount>,

    pub payment_token_mint: InterfaceAccount<'info, Mint>,

    pub system_program: Program<'info, System>,
    pub token_program: Interface<'info, TokenInterface>,
}