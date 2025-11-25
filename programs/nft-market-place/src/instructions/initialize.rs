use anchor_lang::prelude::*;
use anchor_spl::token::{Token, Mint, TokenAccount};

use crate::state::GlobalConfig;
// use crate::errors::ErrorCode;
// use crate::constants::DEPLOYER_PUBKEY;

pub fn initialize_marketplace(ctx: Context<Initialize>, fee_basic_points: u16) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.owner = ctx.accounts.signer.key();
    config.fee_basic_points = fee_basic_points;
    config.bump = ctx.bumps.config;
    config.treasury_bump = ctx.bumps.treasury;

    Ok(())
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub signer: Signer<'info>,

    #[account(
        init,
        payer = signer,
        seeds = [b"config"],
        bump,
        space = 8 + GlobalConfig::INIT_SPACE,
        // constraint = signer.key() == DEPLOYER_PUBKEY @ ErrorCode::UnauthorizedInit,
    )]
    pub config: Account<'info, GlobalConfig>,

    pub treasury_mint: Account<'info, Mint>,

    #[account(
        init,
        payer = signer,
        token::mint = treasury_mint,
        token::authority = signer,
        seeds = [b"treasury"],
        bump,
    )]
    pub treasury: Account<'info, TokenAccount>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>
}
