use anchor_lang::prelude::*;
use anchor_spl::token_interface::{
    Mint, TokenAccount, TokenInterface, 
    transfer_checked, TransferChecked, 
    close_account, CloseAccount
};

use crate::state::Listing;
use crate::errors::ErrorCode;

pub fn purchase_listing(ctx: Context<PurchaseListing>) -> Result<()> {
    let listing = &ctx.accounts.listing;
    
    // Validate listing is active
    require!(listing.is_active, ErrorCode::ListingNotActive);
    
    // Transfer payment tokens from buyer to seller
    let payment_accounts = TransferChecked {
        from: ctx.accounts.buyer_payment_ata.to_account_info(),
        to: ctx.accounts.seller_payment_ata.to_account_info(),
        authority: ctx.accounts.buyer.to_account_info(),
        mint: ctx.accounts.payment_token_mint.to_account_info(),
    };
    
    transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            payment_accounts,
        ),
        listing.amount_requested,
        ctx.accounts.payment_token_mint.decimals,
    )?;
    
    // Transfer tokens from escrow to buyer using listing PDA as authority
    let seeds = &[
        b"listing",
        listing.token_mint.as_ref(),
        listing.payment_mint.as_ref(),
        listing.seller.as_ref(),
        &listing.listing_id.to_le_bytes(),
        &[listing.bump],
    ];
    let signer_seeds = &[&seeds[..]];
    
    let token_accounts = TransferChecked {
        from: ctx.accounts.listing_escrow.to_account_info(),
        to: ctx.accounts.buyer_token_ata.to_account_info(),
        authority: ctx.accounts.listing.to_account_info(),
        mint: ctx.accounts.seller_token_mint.to_account_info(),
    };
    
    transfer_checked(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            token_accounts,
            signer_seeds,
        ),
        listing.amount_offered,
        ctx.accounts.seller_token_mint.decimals,
    )?;
    
    // Close the escrow account and return rent to seller
    let close_accounts = CloseAccount {
        account: ctx.accounts.listing_escrow.to_account_info(),
        destination: ctx.accounts.seller.to_account_info(),
        authority: ctx.accounts.listing.to_account_info(),
    };
    
    close_account(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            close_accounts,
            signer_seeds,
        ),
    )?;
    
    // Mark listing as inactive
    ctx.accounts.listing.is_active = false;
    ctx.accounts.listing.updated_at = Clock::get()?.unix_timestamp;
    
    Ok(())
}

#[derive(Accounts)]
pub struct PurchaseListing<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,

    /// CHECK: Seller receives payment and rent refund
    #[account(mut)]
    pub seller: UncheckedAccount<'info>,

    #[account(
        mut,
        constraint = listing.is_active @ ErrorCode::ListingNotActive,
        constraint = listing.seller == seller.key() @ ErrorCode::InvalidSeller,
    )]
    pub listing: Account<'info, Listing>,

    #[account(
        mut,
        seeds = [
            b"listing_vault",
            listing.key().as_ref(),
        ],
        bump,
        token::authority = listing,
        token::token_program = token_program,
        constraint = listing_escrow.mint == listing.token_mint @ ErrorCode::InvalidEscrowMint,
    )]
    pub listing_escrow: InterfaceAccount<'info, TokenAccount>,

    // Buyer's token accounts
    #[account(mut)]
    pub buyer_token_ata: InterfaceAccount<'info, TokenAccount>,

    #[account(mut)]
    pub buyer_payment_ata: InterfaceAccount<'info, TokenAccount>,

    // Seller's payment token account
    #[account(mut)]
    pub seller_payment_ata: InterfaceAccount<'info, TokenAccount>,

    // Mints (validated against listing data)
    #[account(
        constraint = seller_token_mint.key() == listing.token_mint @ ErrorCode::InvalidMint,
    )]
    pub seller_token_mint: InterfaceAccount<'info, Mint>,

    #[account(
        constraint = payment_token_mint.key() == listing.payment_mint @ ErrorCode::InvalidMint,
    )]
    pub payment_token_mint: InterfaceAccount<'info, Mint>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}