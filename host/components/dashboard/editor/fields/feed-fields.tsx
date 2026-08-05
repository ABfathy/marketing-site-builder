"use client";

import { LinkFields, RelationField } from "./relation-fields";
import { NumberField, SelectField, TextAreaField, TextField, ToggleField } from "./field-controls";
import { booleanValue, numberValue, stringValue } from "@/lib/dashboard/editor/section-config";
import type { SectionFieldsProps } from "@/lib/dashboard/editor/types";

export function FeedFields({
  section,
  onChange,
}: SectionFieldsProps) {
  const component = section.__component;
  if (
    component !== "blocks.article-feed" &&
    component !== "blocks.event-feed" &&
    component !== "blocks.people-feed"
  ) {
    return null;
  }

    const isArticle = component === 'blocks.article-feed'
    const isPeople = component === 'blocks.people-feed'
    return (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Eyebrow"
            value={stringValue(section.eyebrow)}
            onChange={(value) => onChange('eyebrow', value)}
          />
          <TextField
            label="Heading"
            value={stringValue(section.heading)}
            onChange={(value) => onChange('heading', value)}
          />
        </div>
        <TextAreaField
          label="Description"
          value={stringValue(section.description)}
          onChange={(value) => onChange('description', value)}
        />
        {isArticle ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField
              label="Card treatment"
              value={stringValue(section.cardTreatment) || 'standard'}
              onChange={(value) => onChange('cardTreatment', value)}
              options={[
                { value: 'standard', label: 'Standard' },
                { value: 'technical', label: 'Technical' },
                { value: 'accented', label: 'Accented' },
              ]}
            />
            <SelectField
              label="Metadata treatment"
              value={stringValue(section.metadataTreatment) || 'standard'}
              onChange={(value) => onChange('metadataTreatment', value)}
              options={[
                { value: 'standard', label: 'Standard' },
                { value: 'inline', label: 'Inline' },
              ]}
            />
            <SelectField
              label="Featured treatment"
              value={stringValue(section.featuredTreatment) || 'standard'}
              onChange={(value) => onChange('featuredTreatment', value)}
              options={[
                { value: 'standard', label: 'Standard' },
                { value: 'stacked', label: 'Stacked' },
              ]}
            />
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField
            label="Layout"
            value={
              stringValue(section.layout) ||
              (isArticle ? 'grid' : isPeople ? 'cards' : 'tiles')
            }
            onChange={(value) => onChange('layout', value)}
            options={
              isArticle
                ? [
                    { value: 'grid', label: 'Grid' },
                    { value: 'list', label: 'List' },
                    { value: 'carousel', label: 'Carousel' },
                    { value: 'featured-stack', label: 'Featured stack' },
                  ]
                : isPeople
                  ? [
                      { value: 'circles', label: 'Circles' },
                      { value: 'cards', label: 'Cards' },
                      { value: 'list', label: 'List' },
                      { value: 'meter', label: 'Meter' },
                    ]
                  : [
                      { value: 'list', label: 'List' },
                      { value: 'tiles', label: 'Tiles' },
                    ]
            }
          />
          <NumberField
            label="Items to show"
            value={numberValue(section.limit, isArticle ? 6 : isPeople ? 6 : 4)}
            onChange={(value) => onChange('limit', value)}
          />
          {isArticle ? (
            <SelectField
              label="Source"
              value={stringValue(section.source) || 'manual'}
              onChange={(value) => onChange('source', value)}
              options={[
                { value: 'manual', label: 'Manual' },
                { value: 'latest', label: 'Latest' },
                { value: 'category', label: 'Category' },
              ]}
            />
          ) : (
            <SelectField
              label={isPeople ? 'Card treatment' : 'Row treatment'}
              value={
                stringValue(
                  isPeople ? section.cardTreatment : section.rowTreatment,
                ) || 'standard'
              }
              onChange={(value) =>
                onChange(isPeople ? 'cardTreatment' : 'rowTreatment', value)
              }
              options={
                isPeople
                  ? [
                      { value: 'standard', label: 'Standard' },
                      { value: 'technical', label: 'Technical' },
                      { value: 'accented', label: 'Accented' },
                    ]
                  : [
                      { value: 'standard', label: 'Standard' },
                      { value: 'accented', label: 'Accented' },
                    ]
              }
            />
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {isArticle ? (
            <>
              <ToggleField
                label="Show author"
                checked={booleanValue(section.showAuthor, true)}
                onChange={(value) => onChange('showAuthor', value)}
              />
              <ToggleField
                label="Show featured author"
                checked={booleanValue(section.showFeaturedAuthor)}
                onChange={(value) => onChange('showFeaturedAuthor', value)}
              />
              <ToggleField
                label="Show category"
                checked={booleanValue(section.showCategory, true)}
                onChange={(value) => onChange('showCategory', value)}
              />
              <ToggleField
                label="Show read time"
                checked={booleanValue(section.showReadTime, true)}
                onChange={(value) => onChange('showReadTime', value)}
              />
              <ToggleField
                label="Show featured read time"
                checked={booleanValue(section.showFeaturedReadTime)}
                onChange={(value) => onChange('showFeaturedReadTime', value)}
              />
              <ToggleField
                label="Show cover"
                checked={booleanValue(section.showCover)}
                onChange={(value) => onChange('showCover', value)}
              />
              <ToggleField
                label="Show description"
                checked={booleanValue(section.showDescription)}
                onChange={(value) => onChange('showDescription', value)}
              />
              <ToggleField
                label="Show signal score"
                checked={booleanValue(section.showSignalScore)}
                onChange={(value) => onChange('showSignalScore', value)}
              />
            </>
          ) : isPeople ? (
            <ToggleField
              label="Show coverage"
              checked={booleanValue(section.showCoverage)}
              onChange={(value) => onChange('showCoverage', value)}
            />
          ) : null}
        </div>
        {isArticle ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <RelationField
                label="Articles"
                value={section.articles}
                multiple
                hint="The CMS order is used for the feed. Manage connected articles in the CMS."
              />
              <RelationField
                label="Featured article"
                value={section.featuredArticle}
                hint="Shown in the featured slot when the layout supports it. Manage the relationship in the CMS."
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <RelationField
                label="Category filter"
                value={section.category}
                hint="Used when Source is Category. Manage the relationship in the CMS."
              />
              <LinkFields
                label="See-all action"
                value={section.seeAllLink}
                onChange={(value) => onChange('seeAllLink', value)}
              />
            </div>
          </>
        ) : component === 'blocks.event-feed' ? (
          <>
            <RelationField
              label="Events"
              value={section.events}
              multiple
              hint="The CMS order is used for the feed. Manage connected events in the CMS."
            />
            <LinkFields
              label="See-all action"
              value={section.seeAllLink}
              onChange={(value) => onChange('seeAllLink', value)}
            />
          </>
        ) : (
          <>
            <RelationField
              label="People"
              value={section.people}
              multiple
              hint="The CMS order is used for the feed. Manage connected people in the CMS."
            />
            <LinkFields
              label="See-all action"
              value={section.seeAllLink}
              onChange={(value) => onChange('seeAllLink', value)}
            />
          </>
        )}
      </>
    )
}
