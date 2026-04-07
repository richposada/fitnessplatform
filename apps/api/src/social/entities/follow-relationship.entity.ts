import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index,
  Unique,
} from 'typeorm';
import { UserEntity } from '../../users/user.entity';

@Entity('follow_relationships')
@Unique(['follower_id', 'followee_id'])
export class FollowRelationshipEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  @Index()
  follower_id: string;

  @Column({ type: 'uuid' })
  @Index()
  followee_id: string;

  @Column({ type: 'varchar', length: 16, default: 'accepted' })
  status: 'accepted' | 'pending';

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'follower_id' })
  follower: UserEntity;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'followee_id' })
  followee: UserEntity;
}
