import { type IDiscussionSource, type IRichTextNode } from '@repo/shared/interfaces';
import { CONCEPT_NODE } from '@repo/shared/utils';
import { Injectable } from '@nestjs/common';
import { getTransformedBaseFields } from '@database/base.transform';
import { InjectModel } from '@nestjs/mongoose';
import { MaterialDto } from '@repo/shared/validations';
import { Model, Types } from 'mongoose';
import { Material, MaterialDocument } from './material.schema';

/**
 * What the list routes leave out: the lesson body, which is nearly all of a lesson's size (30 MB of
 * an organization's 31 MB on dev). Attachments stay, because list screens count them and their
 * videos. A screen that shows or edits the body reads the lesson by id, or several by `material/ids`.
 */
const LIST_EXCLUDED_FIELDS = '-content';

/** A lesson cut down to its concept cards, for the course's notes. */
export interface ILessonCards {
  _id: string;
  name: string;
  cards: IRichTextNode[];
}

@Injectable()
export class MaterialService {
  constructor(@InjectModel(Material.name) private materialModel: Model<MaterialDocument>) {}

  /**
   * The wire shape of a material.
   *
   * Spread rather than a field list, so a plain field added to the schema needs no change here.
   * Only the values whose stored type differs from the contract are named: an `ObjectId` becomes a
   * string, a `Date` an ISO string.
   *
   * `__v` is removed because the apps post a loaded row straight back on the next edit, where the
   * global `forbidNonWhitelisted` rejects it with "property __v should not exist".
   */
  getTransformedMaterial(material: MaterialDocument): MaterialDto {
    // Cast only to make the delete legal: `HydratedDocument` types `__v` as required, and TypeScript
    // refuses `delete` on a non-optional property.
    delete (material as { __v?: number }).__v;
    return {
      ...material,
      ...getTransformedBaseFields(material),
      standard: material.standard?.toString(),
      subject: material.subject?.toString(),
      chapter: material.chapter?.toString(),
      course: material.course?.toString(),
    };
  }

  /** The list form, for the `find()` routes. */
  getTransformedMaterials(materials: MaterialDocument[]): MaterialDto[] {
    return (materials ?? []).map((material) => this.getTransformedMaterial(material));
  }

  async upsert(org: Types.ObjectId, payload: MaterialDto): Promise<MaterialDto> {
    const { _id } = payload;
    return this.materialModel
      .findOneAndUpdate(
        // org in the filter so an upsert cannot reach another organization's document
        { _id, org },
        { ...payload },
        { returnDocument: 'after', upsert: true, runValidators: true },
      )
      .lean<MaterialDocument>()
      .then((material) => this.getTransformedMaterial(material));
  }

  /** One at a time, in file order, so `order` values land as the import assigned them. */
  async bulkUpsert(org: Types.ObjectId, materials: MaterialDto[]): Promise<MaterialDto[]> {
    const saved: MaterialDto[] = [];
    for (const material of materials) {
      saved.push(await this.upsert(org, material));
    }
    return saved;
  }

  async getOrgMaterials(org: Types.ObjectId): Promise<MaterialDto[]> {
    return this.materialModel
      .find({ org, _deleted: { $ne: true } })
      .select(LIST_EXCLUDED_FIELDS)
      .lean<MaterialDocument[]>()
      .then((materials) => this.getTransformedMaterials(materials));
  }

  async getStandardAndSubjectMaterials(org: Types.ObjectId, standard: string, subject: string): Promise<MaterialDto[]> {
    return this.materialModel
      .find({ org, standard, subject, _deleted: { $ne: true } })
      .select(LIST_EXCLUDED_FIELDS)
      .sort({ order: 1 })
      .lean<MaterialDocument[]>()
      .then((materials) => this.getTransformedMaterials(materials));
  }

  /** The materials for a set of standards — what a teacher's standard filter asks for in one call. */
  async getMaterialsByStandardIds(org: Types.ObjectId, standardIds: string[]): Promise<MaterialDto[]> {
    return this.materialModel
      .find({ org, standard: { $in: standardIds }, _deleted: { $ne: true } })
      .select(LIST_EXCLUDED_FIELDS)
      .sort({ order: 1 })
      .lean<MaterialDocument[]>()
      .then((materials) => this.getTransformedMaterials(materials));
  }

  async findAll(org: string) {
    return this.materialModel
      .find({ org, _deleted: { $ne: true } })
      .lean<MaterialDocument[]>()
      .then((materials) => this.getTransformedMaterials(materials));
  }

  async findById(org: Types.ObjectId, id: string) {
    return this.materialModel
      .findOne({ _id: id, org, _deleted: { $ne: true } })
      .lean<MaterialDocument>()
      .then((material) => (material ? this.getTransformedMaterial(material) : null));
  }

  /**
   * Names only, for labelling discussion comments. Deleted rows are included: a comment written on
   * a lesson that was later removed still says where it came from.
   */
  async getNamesByIds(org: Types.ObjectId, ids: string[]): Promise<IDiscussionSource[]> {
    if (!ids.length) return [];
    const rows = await this.materialModel
      .find({ _id: { $in: ids }, org }, { name: 1 })
      .lean<{ _id: Types.ObjectId; name: string }[]>();
    return rows.map((row) => ({ _id: String(row._id), name: row.name }));
  }

  /** The materials a course module embeds, fetched in one round trip rather than one id at a time. */
  async getByIds(org: Types.ObjectId, ids: string[]): Promise<MaterialDto[]> {
    if (!ids.length) return [];
    return this.materialModel
      .find({ _id: { $in: ids }, org, _deleted: { $ne: true } })
      .lean<MaterialDocument[]>()
      .then((materials) => this.getTransformedMaterials(materials));
  }

  /**
   * The same rows without their bodies or files — what a syllabus needs. The projection keeps the
   * rich text out of the query itself, which is what makes a long course's outline small.
   */
  async getOutlineByIds(org: Types.ObjectId, ids: string[]): Promise<MaterialDto[]> {
    if (!ids.length) return [];
    return this.materialModel
      .find({ _id: { $in: ids }, org, _deleted: { $ne: true } })
      .select('-content -attachments')
      .lean<MaterialDocument[]>()
      .then((materials) =>
        this.getTransformedMaterials(materials).map((material) => ({ ...material, attachments: [] })),
      );
  }

  /**
   * Lessons' concept cards alone. The database picks them out of each body, so a course's notes do
   * not pull every lesson across: 1.7 MB rather than 6.3 for a course of 82 lessons. It reads the
   * body's top level only, which is where every card sits; one placed inside a quote is not found.
   */
  async getConceptCardsByIds(org: Types.ObjectId, ids: string[]): Promise<ILessonCards[]> {
    if (!ids.length) return [];
    const isConcept = { $eq: ['$$node.type', CONCEPT_NODE] };
    const rows = await this.materialModel
      .find(
        { _id: { $in: ids }, org, _deleted: { $ne: true } },
        { name: 1, 'content.doc.content': { $filter: { input: '$content.doc.content', as: 'node', cond: isConcept } } },
      )
      .lean<Pick<MaterialDocument, '_id' | 'name' | 'content'>[]>();
    return rows.map((row) => ({
      _id: String(row._id),
      name: row.name,
      cards: row.content?.doc?.content ?? [],
    }));
  }

  async findByCourse(org: Types.ObjectId, courseId: string) {
    return this.materialModel
      .find({ course: courseId, org, _deleted: { $ne: true } })
      .lean<MaterialDocument[]>()
      .then((materials) => this.getTransformedMaterials(materials));
  }
}
