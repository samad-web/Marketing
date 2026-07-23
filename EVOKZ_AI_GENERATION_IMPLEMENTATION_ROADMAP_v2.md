# EVOKZ AI Generation System - Master Implementation Roadmap

> **Mission:** Build a universal AI-powered poster generation platform
> that produces professional, brand-consistent marketing creatives for
> **any industry** using a single extensible architecture.

------------------------------------------------------------------------

# General Rules (Applies to Every Phase)

For every phase Claude Code must:

1.  Read the current phase completely.
2.  Analyze the existing implementation.
3.  Produce an implementation plan.
4.  Implement **only** the current phase.
5.  Do not move to the next phase automatically.
6.  Verify:
    -   Build succeeds
    -   No TypeScript errors
    -   No lint errors
    -   No broken imports
    -   Existing functionality remains intact
    -   UI works correctly
7.  Summarize modified files.
8.  Stop and wait for approval.

------------------------------------------------------------------------

# Phase 0 --- AI Architecture & Technical Design (MANDATORY)

## Goal

Design the complete AI architecture **before writing production code**.

## Tasks

### 1. Review Existing Architecture

Analyze:

-   Current frontend structure
-   Current backend services
-   Database schema
-   Existing client model
-   OpenAI integration
-   Image generation flow
-   Template system
-   Global Admin module
-   Authentication
-   API structure

Identify reusable components and technical debt.

------------------------------------------------------------------------

### 2. Design AI Service Architecture

Create a service-oriented architecture.

Suggested services:

-   Brand Profile Service
-   Industry Detection Service
-   Prompt Optimizer Service
-   Style Engine
-   Composition Engine
-   Image Generation Service
-   Quality Validation Service
-   AI Review Service
-   Learning Service

Define responsibilities and boundaries for each service.

------------------------------------------------------------------------

### 3. Database Design

Design new entities including:

-   ClientBrandProfile
-   AI Generation History
-   Prompt History
-   User Feedback
-   Style Presets
-   Industry Presets
-   Learning Preferences

Do **not** implement yet.

------------------------------------------------------------------------

### 4. API Contracts

Define endpoints, request/response models, validation rules, and error
handling.

------------------------------------------------------------------------

### 5. Frontend Architecture

Plan:

-   AI Brand Profile screens
-   Client card enhancements
-   Editable forms
-   AI generation pipeline UI
-   Loading states
-   Error states

------------------------------------------------------------------------

### 6. Deliverables

Produce:

-   AI_ARCHITECTURE.md
-   Database schema proposal
-   API contract proposal
-   Folder structure proposal
-   Risks and mitigation
-   Implementation order confirmation

No production code in this phase.

STOP.

------------------------------------------------------------------------

# Phase 1 --- Brand Profile Foundation

Create a dedicated **ClientBrandProfile** entity.

Keep business data and AI data separated.

Business data remains in Client.

AI behavior lives in ClientBrandProfile.

Required: - Business Name - Industry - Sub Industry - Business
Description

Optional: - Personality - Style - Tone - Colors - Target Audience -
Campaign Goals - Preferred Imagery - Keywords - Negative Keywords -
Composition - Lighting - Aspect Ratio - Visual Quality

Verify CRUD.

STOP.

------------------------------------------------------------------------

# Phase 2 --- Global Admin Client Cards

Enhance every client card.

Display:

-   Logo
-   Business Name
-   Industry
-   Brand Personality
-   Preferred Style
-   Target Audience
-   Campaign Goal
-   AI Profile Status
-   Google
-   Drive
-   WhatsApp

Buttons:

-   Open Client
-   Edit Client
-   AI Brand Profile

Expandable section:

-   Tone
-   Keywords
-   Negative Keywords
-   Preferred Imagery
-   Composition
-   Lighting
-   Aspect Ratio

All editable.

STOP.

------------------------------------------------------------------------

# Phase 3 --- AI Brand Profile Generator

Button:

**✨ Generate AI Brand Profile**

Input:

-   Business Name
-   Industry
-   Sub Industry
-   Business Description

Generate:

-   Personality
-   Tone
-   Audience
-   Goals
-   Styles
-   Colors
-   Preferred Imagery
-   Industry Keywords
-   Negative Keywords
-   Composition
-   Lighting

Allow manual edits.

STOP.

------------------------------------------------------------------------

# Phase 4 --- Industry Detection Engine

Automatically classify:

-   Industry
-   Sub Industry
-   Campaign Type

Based on:

-   Brand Profile
-   User Prompt

No hardcoded industry logic.

STOP.

------------------------------------------------------------------------

# Phase 5 --- Prompt Optimizer

Never send raw prompts.

Combine:

-   User Prompt
-   Brand Profile
-   Style
-   Tone
-   Colors
-   Audience
-   Campaign Goal
-   Keywords
-   Negative Keywords

Generate optimized OpenAI prompt.

Always request:

-   no text
-   no logo
-   no watermark
-   commercial photography
-   negative space
-   portrait composition

STOP.

------------------------------------------------------------------------

# Phase 6 --- Style Engine

Create reusable styles:

-   Luxury
-   Premium
-   Corporate
-   Minimal
-   Editorial
-   Industrial
-   Elegant
-   Modern
-   Playful

Industry-independent.

STOP.

------------------------------------------------------------------------

# Phase 7 --- Composition Engine

Support:

-   Left text space
-   Right text space
-   Center focus
-   Top focus
-   Bottom focus
-   Portrait
-   Landscape
-   Square

Inject composition into prompts.

STOP.

------------------------------------------------------------------------

# Phase 8 --- OpenAI Image Generation

Continue using only OpenAI Images API.

Generate visuals only.

Never ask AI to create text or logos.

STOP.

------------------------------------------------------------------------

# Phase 9 --- Quality Validation

Automatically verify:

-   Orientation
-   Resolution
-   No text
-   No logo
-   No watermark
-   Subject visible
-   Overlay space available
-   No major visual defects

Regenerate automatically if validation fails.

STOP.

------------------------------------------------------------------------

# Phase 10 --- Brand Overlay

Overlay:

-   Logo
-   Heading
-   Description
-   CTA
-   Contact
-   Website
-   Icons

Typography handled by EVOKZ.

STOP.

------------------------------------------------------------------------

# Phase 11 --- AI Review

Run AI review before presenting.

Check:

-   Brand consistency
-   Marketing suitability
-   Industry relevance
-   Professional quality

Regenerate if required.

STOP.

------------------------------------------------------------------------

# Phase 12 --- Learning Engine

Track:

-   Downloads
-   Likes
-   Regenerations
-   Edits
-   Rejections

Use learning to improve future prompt generation.

STOP.

------------------------------------------------------------------------

# Final Validation

Validate across:

-   Construction
-   Interior Design
-   Logistics
-   Healthcare
-   Education
-   Restaurant
-   Jewellery
-   Real Estate
-   Manufacturing
-   Retail
-   Finance
-   Fitness

Expected output:

-   Correct industry visuals
-   Clean composition
-   Brand consistency
-   No embedded text
-   Professional marketing quality

Deliver final report including:

-   Architecture summary
-   Modified files
-   Remaining technical debt
-   Future improvements
